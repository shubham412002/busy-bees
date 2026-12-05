import { Routes } from '@angular/router';
import { authGuard } from './core';
import { Dashboard, Login, Shell } from './shell';
import { BlogList, Enquiries, FilmsAdmin, GalleryEdit, Galleries, MediaAdmin, PageEdit, PagesList, PostEdit, Reviews, Settings, Users } from './content';

export const routes: Routes = [
  { path: 'login', component: Login, title: 'Sign in · Busy Bee Admin' },
  {
    path: '', component: Shell, canActivate: [authGuard], children: [
      { path: '', component: Dashboard, title: 'Dashboard · Busy Bee Admin' },
      { path: 'enquiries', component: Enquiries, title: 'Enquiries · Busy Bee Admin' },
      { path: 'pages', component: PagesList, title: 'Pages · Busy Bee Admin' },
      { path: 'pages/:key', component: PageEdit, title: 'Edit page · Busy Bee Admin' },
      { path: 'galleries', component: Galleries, title: 'Galleries · Busy Bee Admin' },
      { path: 'galleries/:id', component: GalleryEdit, title: 'Edit gallery · Busy Bee Admin' },
      { path: 'films', component: FilmsAdmin, title: 'Films · Busy Bee Admin' },
      { path: 'reviews', component: Reviews, title: 'Reviews · Busy Bee Admin' },
      { path: 'blog', component: BlogList, title: 'Blog · Busy Bee Admin' },
      { path: 'blog/:id', component: PostEdit, title: 'Edit post · Busy Bee Admin' },
      { path: 'media', component: MediaAdmin, title: 'Media · Busy Bee Admin' },
      { path: 'settings', component: Settings, title: 'Settings · Busy Bee Admin' },
      { path: 'users', component: Users, title: 'Users · Busy Bee Admin' }
    ]
  },
  { path: '**', redirectTo: '' }
];
