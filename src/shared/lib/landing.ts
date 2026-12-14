// Where a signed-in user lands by default: the super admin's hidden area, everyone else the
// dashboard. The `?redirect=` deep link still wins over this in the login view.
export function landingPath(isSuperAdmin: boolean | undefined): string {
  return isSuperAdmin === true ? '/m/super-admin' : '/m/dashboard'
}
