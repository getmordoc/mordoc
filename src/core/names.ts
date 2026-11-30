/**
 * The rules for the names Mordoc puts in a path, in one place, so every
 * check and its error message say the same thing.
 */

/** The names of pages and folders, and the id and the parts of the route prefix of an API. */
const VALID_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/**
 * An `operationId`: the characters of a name, and also `.`, because some
 * APIs use ids such as `payments.create`, and the API team owns them.
 */
const VALID_OPERATION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** `VALID_NAME` as a sentence, for an error message: "The name 'x' may only use …". */
export const NAME_RULE =
  'may only use the letters a-z and A-Z, the digits 0-9, hyphens and underscores, and must start with a letter or a digit';

/** `VALID_OPERATION_ID` as a sentence, for an error message. */
export const OPERATION_ID_RULE =
  'may only use the letters a-z and A-Z, the digits 0-9, hyphens, underscores and dots, and must start with a letter or a digit';

/**
 * Says whether a name may be a part of a path: the name of a page, without
 * `.md`, or of a folder, and the id and each part of the route prefix of an
 * API.
 */
export function isValidName(name: string): boolean {
  return VALID_NAME.test(name);
}

/**
 * Says whether an `operationId` may make the path of a page and the name of
 * an enrichment file. Anything else, such as `支払い作成` or `größe`, would
 * lose characters in the path, or leave nothing of it.
 */
export function isValidOperationId(operationId: string): boolean {
  return VALID_OPERATION_ID.test(operationId);
}
