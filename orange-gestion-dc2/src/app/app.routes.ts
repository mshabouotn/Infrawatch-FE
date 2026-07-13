import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login/login.component';
import { UserListComponent } from './users/user/list/user-list.component';
import { UserFormComponent } from './users/user/form/user-form.component';
import { ForgetPasswordComponent } from './auth/forget-password/forget-password.component';
import { ResetPasswordComponent } from './auth/reset-password/reset-password.component';
import { adminGuard } from './auth/services/admin.guard';
import { ImageViewerComponent } from './datacenter/salle/image-viewer.component';
import { LayoutComponent } from './layout/layout.component';
import { RackListComponent } from './datacenter/rack/rack-list.component';
import { RackFormComponent } from './datacenter/rack/form/rack-form.component';
import { ServeurListComponent } from './datacenter/serveurs/list/serveur-list.component';
import { ServeurFormComponent } from './datacenter/serveurs/form/serveur-form.component';
import { ServiceListComponent } from './datacenter/service-serveur/list/service-list.component';
import { ServiceFormComponent } from './datacenter/service-serveur/form/service-form.component';
import { SalleViewComponent } from './datacenter/salle-view/salle-view.component';
import { RangeeListComponent } from './datacenter/rangee/list/rangee-list.component';
import { RangeeFormComponent } from './datacenter/rangee/form/rangee-form.component';
import { authGuard } from './auth/services/auth.guard';
import { ChatShellComponent } from './ai/Chatshell.component';
import { OccupationChartComponent } from './ai/prediction/predict';
import { ServiceOccupationComponent } from './ai/prediction/service-occupation.component';
import { PduListComponent } from './pdu/list.component';
import { PduFormComponent } from './pdu/form.component';
import { PduConfigComponent } from './pdu/pdu-config.component';
import { roleGuard } from './pdu/role.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },

  // Public routes (outside Layout)
  { path: 'login', component: LoginComponent },
  { path: 'forgot-password', component: ForgetPasswordComponent },
  { path: 'reset-password', component: ResetPasswordComponent },

  // Protected routes (inside Layout)
  {
    path: '',
    component: LayoutComponent,
     canActivate: [authGuard],
    children: [
      { path: 'users', component: UserListComponent, canActivate: [adminGuard] },
      { path: 'users/new', component: UserFormComponent, canActivate: [adminGuard] },
      { path: 'users/edit/:id', component: UserFormComponent, canActivate: [adminGuard] },



      {
        path: 'profile',
        loadComponent: () => import('./layout/MAJ_profil/profile.component').then(m => m.ProfileComponent),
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
        path: 'salles/new/:dcId',
        loadComponent: () => import('./datacenter/salle/form/salle-form.component').then(m => m.SalleFormComponent),
        canActivate: [adminGuard]
      },
      {
        path: 'salles/edit/:id',
        loadComponent: () => import('./datacenter/salle/form/salle-form.component').then(m => m.SalleFormComponent),
        canActivate: [adminGuard]
      },

      {
    path: 'racks',
    component: RackListComponent,

  },

  {
    path: 'racks/new',
    component: RackFormComponent,

  },
  {
    path: 'racks/edit/:id',
    component: RackFormComponent,

  },

  // ---- SERVEURS ----
  {
    path: 'serveurs',
    component: ServeurListComponent,

  },
  {
    path: 'serveurs/new',
    component: ServeurFormComponent,

  },
  {
    path: 'serveurs/edit/:id',
    component: ServeurFormComponent,

  },

  // Routes services
{
  path: 'services',
  component: ServiceListComponent,
  canActivate: [adminGuard]
},
{
  path: 'services/new',     // Admin uniquement (vérifié dans le composant)
  component: ServiceFormComponent,
  canActivate: [adminGuard]
},
{
  path: 'services/edit/:id', // Admin uniquement (vérifié dans le composant)
  component: ServiceFormComponent,
  canActivate: [adminGuard]
},{
  path: 'salleview/:id',
  component: SalleViewComponent
}
,
{
  path: 'rangee',
  component:RangeeListComponent,
  runGuardsAndResolvers: 'always'

},
{ path: 'rangees/new',      component: RangeeFormComponent  },
{ path: 'rangees/edit/:id', component: RangeeFormComponent },

{
path: 'dashboard',
loadComponent: () =>
import('./dashboard/dashboard.component')
.then(m => m.DashboardComponent)
},

{
    path: 'datacenter/:id/salles',
    loadComponent: () =>
      import('./dashboard/salle-dashboard.component')
        .then(m => m.SalleDashboardComponent)
  },

  {
    path: 'sallesview/:id',
    loadComponent: () =>
      import('./datacenter/salle-view/salle-view.component').then(m => m.SalleViewComponent)
  },
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
   { path: 'chat', component: ChatShellComponent }
,
   {
  path: 'prediction',
  component: OccupationChartComponent
}

,
{
  path: 'pdus',
  component: PduListComponent,
},


{ path: 'pdus', component: PduListComponent },
{ path: 'pdus/new', component: PduFormComponent,  canActivate: [roleGuard(['ADMIN', 'RESPONSABLE_ENVIRONNEMENT'])] },
{ path: 'pdus/edit/:id', component: PduFormComponent, canActivate: [adminGuard] },
{ path: 'pdu-config', component: PduConfigComponent, canActivate: [roleGuard(['ADMIN', 'RESPONSABLE_ENVIRONNEMENT'])] },

{
  path: 'service-occupation',
    component: ServiceOccupationComponent
},


    ]
  },

   {
        path: 'salles/image',
        component: ImageViewerComponent
      },

  // Wildcard route - should be last
  { path: '**', redirectTo: '/login' }
];
