/** Generic list envelope returned by the collection endpoints: `{ data, meta }`.
 *
 * @param T The type of the items in the list.
 */
export interface ListResponse<T> {
  data?: T[];
  meta?: unknown;
}
