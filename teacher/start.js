import {guardTeacher} from '../teacher-access.js?v=20261129124528536';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129124528536');
  document.querySelector('main').hidden=false;
}
