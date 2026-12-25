// imageCdn — public identifiers of the CloudFront distribution that serves PYQ images (C007)

/** Mongo still stores links to the old public bucket; only links with this prefix are rewritten. */
export const S3_IMAGE_ORIGIN = "https://cat-pyqs.s3.us-east-1.amazonaws.com/";

export const IMAGE_CDN_ORIGIN = "https://DISTRIBUTION_PENDING.cloudfront.net/";

/** CloudFront public key "studynaksha-pyq-images-2026-12" in key group "studynaksha-pyq-images". */
export const IMAGE_CDN_KEY_PAIR_ID = "K8ABBW6AIT8YD";

/**
 * 2036-01-01T00:00:00Z. Signing exists so only real files can be fetched, not to expire links:
 * the images are public, and paper pages are built once per deploy. One fixed expiry keeps every
 * link stable, so browsers cache it. Revoke by rotating the key pair.
 */
export const IMAGE_CDN_LINK_EXPIRES_EPOCH_S = 2082758400;

/** Server-only env var holding the PEM private key that matches IMAGE_CDN_KEY_PAIR_ID. */
export const IMAGE_CDN_PRIVATE_KEY_ENV = "IMAGE_CDN_PRIVATE_KEY";
