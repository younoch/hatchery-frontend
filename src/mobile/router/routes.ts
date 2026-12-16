import type { RouteRecordRaw } from 'vue-router'
import MobileShell from '@/mobile/layouts/MobileShell.vue'

export const mobileRoutes: RouteRecordRaw[] = [
  {
    path: '/m/login',
    component: () => import('@/mobile/views/LoginView.vue'),
    meta: { public: true, titleKey: 'auth.login.title' },
  },
  {
    path: '/m/change-password',
    component: () => import('@/mobile/views/ChangePasswordView.vue'),
    meta: { titleKey: 'auth.changePassword.title' },
  },
  {
    path: '/m',
    component: MobileShell,
    redirect: '/m/dashboard',
    children: [
      {
        path: 'water',
        component: () => import('@/mobile/views/WaterView.vue'),
        meta: { titleKey: 'nav.waterQuality' },
      },
      {
        path: 'water/edit/:id',
        component: () => import('@/mobile/views/WaterEditView.vue'),
        meta: { titleKey: 'water.editTitle' },
      },
      {
        path: 'dashboard',
        component: () => import('@/mobile/views/DashboardView.vue'),
        meta: { titleKey: 'nav.dashboard' },
      },
      {
        path: 'profile',
        component: () => import('@/mobile/views/ProfileView.vue'),
        meta: { titleKey: 'nav.profile' },
      },
      {
        path: 'profile/edit',
        component: () => import('@/mobile/views/ProfileEditView.vue'),
        meta: { titleKey: 'profile.editTitle' },
      },
      {
        path: 'manage/users',
        component: () => import('@/mobile/views/UsersView.vue'),
        meta: { titleKey: 'manage.usersTitle' },
      },
      {
        path: 'manage/users/new',
        component: () => import('@/mobile/views/UserCreateView.vue'),
        meta: { titleKey: 'manage.newUserTitle' },
      },
      {
        path: 'manage/users/:id',
        component: () => import('@/mobile/views/UserEditView.vue'),
        meta: { titleKey: 'manage.usersTitle' },
      },
      {
        path: 'manage/tanks',
        component: () => import('@/mobile/views/TanksView.vue'),
        meta: { titleKey: 'manage.tanksTitle' },
      },
      {
        path: 'manage/tanks/new',
        component: () => import('@/mobile/views/TankFormView.vue'),
        meta: { titleKey: 'manage.newTankTitle' },
      },
      {
        path: 'manage/tanks/:id',
        component: () => import('@/mobile/views/TankFormView.vue'),
        meta: { titleKey: 'manage.editTankTitle' },
      },
      {
        path: 'manage/roles',
        component: () => import('@/mobile/views/RolesView.vue'),
        meta: { titleKey: 'manage.rolesTitle' },
      },
      {
        path: 'manage/roles/:id',
        component: () => import('@/mobile/views/RoleEditView.vue'),
        meta: { titleKey: 'manage.editRoleTitle' },
      },
      // Step 33: only by typing the URL; nothing links here. The router guard lets in the super
      // admin only, and each page is its own chunk that a normal user never downloads.
      {
        path: 'super-admin',
        component: () => import('@/mobile/views/SuperAdminView.vue'),
        meta: { titleKey: 'superAdmin.title', superAdminOnly: true },
      },
      {
        path: 'super-admin/new',
        component: () => import('@/mobile/views/SuperAdminCreateView.vue'),
        meta: { titleKey: 'superAdmin.newTitle', superAdminOnly: true },
      },
      // Step 34: the role templates, in the same hidden area (`/roles/new` before `/roles/:id`).
      {
        path: 'super-admin/roles',
        component: () => import('@/mobile/views/SuperAdminRolesView.vue'),
        meta: { titleKey: 'superAdmin.rolesTitle', superAdminOnly: true },
      },
      {
        path: 'super-admin/roles/new',
        component: () => import('@/mobile/views/SuperAdminRoleFormView.vue'),
        meta: { titleKey: 'superAdmin.newRole', superAdminOnly: true },
      },
      {
        path: 'super-admin/roles/:id',
        component: () => import('@/mobile/views/SuperAdminRoleFormView.vue'),
        meta: { titleKey: 'superAdmin.editRoleTitle', superAdminOnly: true },
      },
      {
        path: 'manage/tanks/new',
        component: () => import('@/mobile/views/PlaceholderView.vue'),
        meta: { titleKey: 'manage.tanksTitle' },
      },
      {
        path: 'manage/tanks/:id',
        component: () => import('@/mobile/views/PlaceholderView.vue'),
        meta: { titleKey: 'manage.tanksTitle' },
      },
      {
        path: ':pathMatch(.*)*',
        component: () => import('@/mobile/views/PlaceholderView.vue'),
        meta: { titleKey: 'nav.waterQuality' },
      },
    ],
  },
]
