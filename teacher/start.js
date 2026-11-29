import {guardTeacher} from '../teacher-access.js?v=20261129111125180';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129111125180');
  document.querySelector('main').hidden=false;
}
