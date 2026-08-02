/**
 * Amazon QuickSight Integration
 * 
 * SETUP REQUIRED:
 * 1. Create a QuickSight dashboard in your AWS account
 * 2. Set the environment variables below
 * 3. Ensure your IAM role has quicksight:GenerateEmbedUrlForAnonymousUser permission
 * 
 * Environment Variables:
 * - AWS_REGION: Your AWS region (e.g., us-east-1)
 * - QUICKSIGHT_ACCOUNT_ID: Your AWS account ID
 * - QUICKSIGHT_DASHBOARD_ID: The ID of your published dashboard
 * - QUICKSIGHT_NAMESPACE: QuickSight namespace (default: "default")
 * - QUICKSIGHT_TOPIC_ID: The Q Topic ID for embedding the Q search bar
 */

// QuickSight Configuration
export const QUICKSIGHT_CONFIG = {
  region: process.env.AWS_REGION || 'us-east-1',
  accountId: process.env.QUICKSIGHT_ACCOUNT_ID || '',
  dashboardId: process.env.QUICKSIGHT_DASHBOARD_ID || '',
  topicId: process.env.QUICKSIGHT_TOPIC_ID || '',
  namespace: process.env.QUICKSIGHT_NAMESPACE || 'default',
  // Session timeout in minutes
  sessionLifetimeInMinutes: 120,
  // Allowed domains for embedding
  allowedDomains: [
    'http://localhost:5173',   // Vite dev server
    'http://localhost:3001',   // Express server
    'https://your-production-domain.com'
  ]
};

/**
 * Generate an anonymous embed URL for QuickSight dashboard
 * @returns {Promise<string>} Embed URL
 */
export async function generateEmbedUrl() {
  const { QuickSightClient, GenerateEmbedUrlForAnonymousUserCommand } = await import('@aws-sdk/client-quicksight');

  const client = new QuickSightClient({ region: QUICKSIGHT_CONFIG.region });

  const command = new GenerateEmbedUrlForAnonymousUserCommand({
    AwsAccountId: QUICKSIGHT_CONFIG.accountId,
    Namespace: QUICKSIGHT_CONFIG.namespace,
    SessionLifetimeInMinutes: QUICKSIGHT_CONFIG.sessionLifetimeInMinutes,
    AuthorizedResourceArns: [
      `arn:aws:quicksight:${QUICKSIGHT_CONFIG.region}:${QUICKSIGHT_CONFIG.accountId}:dashboard/${QUICKSIGHT_CONFIG.dashboardId}`
    ],
    ExperienceConfiguration: {
      Dashboard: {
        InitialDashboardId: QUICKSIGHT_CONFIG.dashboardId
      }
    },
    AllowedDomains: QUICKSIGHT_CONFIG.allowedDomains
  });

  const response = await client.send(command);
  return response.EmbedUrl;
}

/**
 * Generate embed URL for QuickSight Q search bar (chat agent)
 * @returns {Promise<string>} Q search bar embed URL
 */
export async function generateQSearchEmbedUrl() {
  const { QuickSightClient, GenerateEmbedUrlForAnonymousUserCommand } = await import('@aws-sdk/client-quicksight');

  const client = new QuickSightClient({ region: QUICKSIGHT_CONFIG.region });

  const command = new GenerateEmbedUrlForAnonymousUserCommand({
    AwsAccountId: QUICKSIGHT_CONFIG.accountId,
    Namespace: QUICKSIGHT_CONFIG.namespace,
    SessionLifetimeInMinutes: QUICKSIGHT_CONFIG.sessionLifetimeInMinutes,
    AuthorizedResourceArns: [
      `arn:aws:quicksight:${QUICKSIGHT_CONFIG.region}:${QUICKSIGHT_CONFIG.accountId}:topic/${QUICKSIGHT_CONFIG.topicId}`
    ],
    ExperienceConfiguration: {
      QSearchBar: {
        InitialTopicId: QUICKSIGHT_CONFIG.topicId
      }
    },
    AllowedDomains: QUICKSIGHT_CONFIG.allowedDomains
  });

  const response = await client.send(command);
  return response.EmbedUrl;
}

/**
 * Check if QuickSight is configured
 * @returns {boolean}
 */
export function isQuickSightConfigured() {
  return !!(QUICKSIGHT_CONFIG.accountId && QUICKSIGHT_CONFIG.dashboardId);
}

/**
 * Check if QuickSight Q (chat agent) is configured
 * @returns {boolean}
 */
export function isQSearchConfigured() {
  return !!(QUICKSIGHT_CONFIG.accountId && QUICKSIGHT_CONFIG.topicId);
}
