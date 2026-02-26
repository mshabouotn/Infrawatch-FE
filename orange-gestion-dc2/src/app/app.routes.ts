import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login/login.component';
import { UserListComponent } from './users/user/list/user-list.component';
import { UserFormComponent } from './users/user/form/user-form.component';
import { ForgetPasswordComponent } from './auth/forget-password/forget-password.component';
import { ResetPasswordComponent } from './auth/reset-password/reset-password.component';
import { adminGuard } from './auth/services/admin.guard';
import { ImageViewerComponent } from './datacenter/salle/image-viewer.component';


export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },

  { path: 'login', component: LoginComponent },

  { path: 'forgot-password', component: ForgetPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },

  { path: 'users', component: UserListComponent, canActivate: [adminGuard] },
  { path: 'users/new', component: UserFormComponent, canActivate: [adminGuard], runGuardsAndResolvers: 'always' },
  { path: 'users/edit/:id', component: UserFormComponent, canActivate: [adminGuard] },

  // Homepage (tous rôles authentifiés)
  {
    path: 'home',
    loadComponent: () => import('./homepage/homepage.component').then(m => m.HomepageComponent),

  },

  // Data Centers
  {
    path: 'datacenters',
    loadComponent: () => import('./datacenter/dc/list/dc-list.component').then(m => m.DcListComponent),

  },
  {
    path: 'datacenters/new',
    loadComponent: () => import('./datacenter/dc/form/dc-form.component').then(m => m.DcFormComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'datacenters/edit/:id',
    loadComponent: () => import('./datacenter/dc/form/dc-form.component').then(m => m.DcFormComponent),
    canActivate: [adminGuard]
  },

  // Salles
  {
    path: 'salles',
    loadComponent: () => import('./datacenter/salle/list/salle-list.component').then(m => m.SalleListComponent),

  },
  {
    path: 'salles/new',
    loadComponent: () => import('./datacenter/salle/form/salle-form.component').then(m => m.SalleFormComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'salles/edit/:id',
    loadComponent: () => import('./datacenter/salle/form/salle-form.component').then(m => m.SalleFormComponent),
    canActivate: [adminGuard]
  },
  {
  path: 'salles/image',
  component: ImageViewerComponent
},



  { path: '**', redirectTo: '/login' }
];
