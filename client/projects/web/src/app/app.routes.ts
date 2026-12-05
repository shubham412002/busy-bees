import { Routes, ResolveFn } from '@angular/router';
import { inject } from '@angular/core';
import { combineLatest, map } from 'rxjs';
import { Api } from './core/api';
import { Home } from './pages/home';
import { About, Blog, Category, Contact, Films, NotFound, PostPage, ProjectPage } from './pages/pages';

const get = (path: string): ResolveFn<any> => () => inject(Api).get(path);

const aboutR: ResolveFn<any> = () => { const a = inject(Api); return combineLatest([a.get('page/about'), a.get('reviews', [])]).pipe(map(([page, reviews]) => ({ page, reviews }))); };
const kidsR: ResolveFn<any> = () => {
  const a = inject(Api);
  return combineLatest([a.get('projects/kids?images=1'), a.get('films/miscellaneous-films')]).pipe(
    map(([d, f]) => ({ ...(d || {}), films: [...(f?.pinned || []), ...(f?.more || [])].filter((x: any) => /baby shower|birthday/i.test(x.type)) })));
};
const projectR = (cat: string): ResolveFn<any> => (route) => inject(Api).get(`projects/${cat}/${encodeURIComponent(route.paramMap.get('slug') || '')}`);
const postR: ResolveFn<any> = (route) => inject(Api).get(`posts/${encodeURIComponent(route.paramMap.get('slug') || '')}`);
const filmsRoute = (key: string) => ({ path: key, component: Films, resolve: { data: get(`films/${key}`) } });

// Same URLs as the original busybeestudio.in (trailing slashes are handled by the router)
export const routes: Routes = [
  { path: '', component: Home, resolve: { data: get('home') } },
  { path: 'about-us', component: About, resolve: { data: aboutR } },
  { path: 'photography/wedding', component: Category, data: { kind: 'wedding' }, resolve: { data: get('projects/wedding?images=1') } },
  { path: 'photography/wedding/:slug', component: ProjectPage, resolve: { data: projectR('wedding') } },
  { path: 'photography/pre-wedding', component: Category, data: { kind: 'pre-wedding' }, resolve: { data: get('projects/pre-wedding') } },
  { path: 'photography/pre-wedding/:slug', component: ProjectPage, resolve: { data: projectR('pre-wedding') } },
  { path: 'photography/commercial', component: Category, data: { kind: 'commercial' }, resolve: { data: get('projects/commercial') } },
  { path: 'photography/commercial/:slug', component: ProjectPage, resolve: { data: projectR('commercial') } },
  { path: 'photography/newborn-kids-maternity', component: Category, data: { kind: 'kids' }, resolve: { data: kidsR } },
  { path: 'photography/newborn-kids-maternity/:slug', component: ProjectPage, resolve: { data: projectR('kids') } },
  filmsRoute('highlights'), filmsRoute('wedding-teasers'), filmsRoute('pre-wedding-films'), filmsRoute('miscellaneous-films'),
  { path: 'blog', component: Blog, resolve: { data: get('posts') } },
  { path: 'contact-us', component: Contact, resolve: { data: get('page/contact') } },
  { path: 'photography', redirectTo: 'photography/wedding', pathMatch: 'full' },
  { path: ':slug', component: PostPage, resolve: { data: postR } },   // blog posts live at the root, like the old site
  { path: '**', component: NotFound }
];
