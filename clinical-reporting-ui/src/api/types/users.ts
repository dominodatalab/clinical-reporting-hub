// Response types for the users API — mirrors the backend UserRef / Member models.

/**
 * A user object returned by the users API.
 *
 * @property {string} id The unique identifier of the user.
 * @property {string} [name] The full name of the user.
 * @property {string} [userName] The username of the user.
 * @property {string} [firstName] The first name of the user.
 * @property {string} [lastName] The last name of the user.
 * @property {string} [email] The email address of the user.
 * @property {string} [emailAddress] An alternative email address of the user.
 * @property {boolean} [editable] Indicates if the user is editable.
 * @property {boolean} [showByDefault] Indicates if the user should be shown by default.
 */
export interface User {
  id: string;
  name?: string;
  userName?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  emailAddress?: string;
  editable?: boolean;
  showByDefault?: boolean;
}
