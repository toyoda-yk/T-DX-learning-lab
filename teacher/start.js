import {guardTeacher} from '../teacher-access.js?v=20261129022934627';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129022934627');
  document.querySelector('main').hidden=false;
}
