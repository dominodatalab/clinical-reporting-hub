/**
 * A Domino project
 *
 * @property {string} id The id of the project.
 * @property {string} [name] The name of the project.
 * @property {string} [ownerId] The id of the project's owner.
 * @property {string} [ownerUsername] The username of the project's owner.
 * @property {object} [tags] An object containing tags associated with the project.
 */
export interface Project {
  id: string;
  name?: string;
  ownerId?: string;
  ownerUsername?: string;
  tags?: { tags?: Array<{ name?: string }> } | Array<{ name?: string }>;
}

/**
 * A collaborator on a project.
 *
 * @property {string} id The unique identifier of the collaborator.
 * @property {string} [userName] The username of the collaborator.
 * @property {string} [firstName] The first name of the collaborator.
 * @property {string} [lastName] The last name of the collaborator.
 * @property {string} [name] The full name of the collaborator.
 * @property {string} [email] The email address of the collaborator.
 * @property {string} [emailAddress] An alternative email address of the collaborator.
 */
export interface ProjectCollaborator {
  id: string;
  userName?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  emailAddress?: string;
}

/**
 * The git information associated with a Domino project.
 *
 * @property {string} [provider] The git provider (e.g., "github", "gitlab").
 * @property {string} [host] The git host (e.g., "github.com").
 * @property {string} [owner] The owner of the git repository.
 * @property {string} [repo] The name of the git repository.
 * @property {string} [uri] The URI of the git repository.
 * @property {string} [defaultRef] The default reference of the git repository.
 * @property {string} [error] Any error message related to fetching the git information.
 */
export interface GitInfo {
  provider?: string;
  host?: string;
  owner?: string;
  repo?: string;
  uri?: string;
  defaultRef?: string;
  error?: string;
}
