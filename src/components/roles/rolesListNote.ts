// The note the role page takes back to the Roles list after a delete
export interface RolesListNote {
  deletedName?: string; // deleted and synced
  syncFailedMessage?: string; // deleted, but the gateway step failed
}
