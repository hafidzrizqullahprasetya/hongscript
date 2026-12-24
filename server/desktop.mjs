import { bearer, deviceAuthorization } from 'better-auth/plugins';
import { APIError } from 'better-auth/api';

export function desktopPlugins() {
  return [
    bearer(),
    deviceAuthorization({
      verificationUri: '/device',
      expiresIn: '5m',
      interval: '5s',
      validateClient: (id) => id === 'hongscript-macos',
      grant: {
        // Use Better Auth's built-in client validation and single-use session grant.
        authorizeRequest: () => undefined,
        getVerificationContext: () => ({}),
        async assertSessionRedemption({ ctx, deviceCode }) {
          if (deviceCode.status !== 'approved') return;
          const adapter = ctx.context.internalAdapter;
          const user = await adapter.findUserById(deviceCode.userId);
          if (!user?.emailVerified ||
              !(await adapter.findAccounts(user.id)).some(a => a.providerId === 'google')) {
            throw new APIError('FORBIDDEN', { error: 'access_denied' });
          }
        },
      },
    }),
  ];
}
