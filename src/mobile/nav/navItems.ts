export interface NavItem {
  key: string
  labelKey: string
  to: string
  iconPath: string
}

// New module = one entry here + one route in mobile/router/routes.ts.
// TODO(Step 20): add a permission key per item and filter by it.
export const navItems: NavItem[] = [
  {
    key: 'water',
    labelKey: 'nav.waterQuality',
    to: '/m/water',
    iconPath: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  },
  {
    key: 'dashboard',
    labelKey: 'nav.dashboard',
    to: '/m/dashboard',
    iconPath: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  },
  {
    key: 'profile',
    labelKey: 'nav.profile',
    to: '/m/profile',
    iconPath:
      'M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8zM5.5 21c0-4.2 2.9-6.5 6.5-6.5s6.5 2.3 6.5 6.5',
  },
]
