
import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';

import { DatabaseService } from '../../database/database.service.js';
import { EmailService } from '../../email/email.service.js';


interface VerificationRecipient {
    id: string;
    email: string;
    displayName: string;
}

@Injectable()
export class EmailVerificationService {
    private readonly appBaseUrl: string;

    private readonly tokenLifetimeMs = 30 * 60 * 1000;

    private readonly logger = new Logger(EmailVerificationService.name);

    constructor(
        private readonly database: DatabaseService,
        private readonly emailService: EmailService,
        private readonly configService: ConfigService,
    ) {
        this.appBaseUrl = this.configService
            .getOrThrow<string>('APP_BASE_URL')
            .replace(/\/+$/, '');
    }

    async sendVerificationEmail(
        recipient: VerificationRecipient,
    ): Promise<void> {
        const rawToken = randomBytes(32).toString('base64url');

        const tokenHash = createHash('sha256')
            .update(rawToken)
            .digest('hex');

        const now = new Date();

        const expiresAt = new Date(
            now.getTime() + this.tokenLifetimeMs,
        );


        const shouldSend = await this.database.client.transaction(async (tx) => {
            const user = await tx.orm.public.User
                .where({ id: recipient.id })
                .forNoKeyUpdate()
                .first();

            if (!user) {
                throw new NotFoundException('User not found');
            }


            if (user.emailVerifiedAt) {
                return false;
            }


            await tx.orm.public.EmailVerificationToken
                .where({
                    userId: recipient.id,
                    usedAt: null,
                })
                .updateAll({
                    usedAt: now,
                });


            await tx.orm.public.EmailVerificationToken.create({
                userId: recipient.id,
                tokenHash,
                expiresAt,
            });

            return true;
        });

        if (!shouldSend) {
            return;
        }


        const verificationUrl = new URL(
            '/verify-email',
            `${this.appBaseUrl}/`,
        );

        verificationUrl.searchParams.set('token', rawToken);

        const safeDisplayName = this.escapeHtml(
            recipient.displayName,
        );

        const url = this.escapeHtml(verificationUrl.toString());

        await this.emailService.send({
            to: recipient.email,
            recipientName: recipient.displayName,
            subject: 'Verify your Disclike email address',
            html: `
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            <title>Verify your email</title>
          </head>
          <body>
            <h2>Verify your email address</h2>

            <p>Hello ${safeDisplayName},</p>

            <p>
              Thank you for registering with Disclike.
              Please verify your email address by clicking
              the button below.
            </p>

            <p>
              <a href="${url}">
                Verify email address
              </a>
            </p>

            <p>
              This verification link expires in 30 minutes.
            </p>

            <p>
              If you did not create this account, you can
              safely ignore this email.
            </p>
          </body>
        </html>
      `,
            text: [
                `Hello ${recipient.displayName},`,
                '',
                'Thank you for registering with Disclike.',
                'Verify your email address using this link:',
                verificationUrl.toString(),
                '',
                'This link expires in 30 minutes.',
                'If you did not create this account, ignore this email.',
            ].join('\n'),
        });
    }

    async verifyEmail(rawToken: string): Promise<{ verified: true }> {
        const tokenHash = createHash('sha256')
            .update(rawToken)
            .digest('hex');

        const now = new Date();

        await this.database.client.transaction(async (tx) => {

            const token = await tx.orm.public.EmailVerificationToken
                .where({
                    tokenHash,
                    usedAt: null,
                })
                .forUpdate()
                .first();

            if (!token || token.expiresAt.getTime() <= now.getTime()) {
                throw new BadRequestException(
                    'Verification token is invalid or expired',
                );
            }


            await tx.orm.public.EmailVerificationToken
                .where({ id: token.id })
                .updateAll({
                    usedAt: now,
                });


            await tx.orm.public.User
                .where({ id: token.userId })
                .updateAll({
                    emailVerifiedAt: now,
                });
        });

        return { verified: true };
    }

    private escapeHtml(value: string): string {
        return value.replace(/[&<>"']/g, (character) => {
            const entities: Record<string, string> = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            };

            return entities[character]!;
        });
    }


    async resendVerificationEmail(email: string): Promise<void> {
        const user = await this.database.client.orm.public.User
            .where({ email })
            .first();

        if (!user || user.emailVerifiedAt) {
            return;
        }

        try {
            await this.sendVerificationEmail({
                id: user.id,
                email: user.email,
                displayName: user.displayName,
            });
        } catch (error: unknown) {

            this.logger.error(
                'Failed to resend email verification',
                error instanceof Error ? error.stack : String(error),
            );
        }
    }
}
