import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login/login.component';
import { UserListComponent } from './users/user/list/user-list.component';
import { UserFormComponent } from './users/user/form/user-form.component';
import { adminGuard } from './auth/services/admin.guard';
import { ForgetPasswordComponent } from './auth/forget-password/forget-password.component';
import { ResetPasswordComponent } from './auth/reset-password/reset-password.component';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },

  { path: 'login', component: LoginComponent },

  { path: 'forgot-password', component: ForgetPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },

  { path: 'users', component: UserListComponent, canActivate: [adminGuard] },
  { path: 'users/new', component: UserFormComponent, canActivate: [adminGuard], runGuardsAndResolvers: 'always' },
  { path: 'users/edit/:id', component: UserFormComponent, canActivate: [adminGuard] },

  { path: '**', redirectTo: '/login' }
];
