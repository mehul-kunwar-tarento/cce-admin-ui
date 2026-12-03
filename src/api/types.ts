// One page of a list, as the client returns it
export interface Page<T> {
  items: T[];
  page: number; // starts at 1
  pageSize: number;
  total: number;
}

// The logged-in user, from GET /me
export interface Me {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[]; // role names, A→Z
  facilityScope: string | null;
}
