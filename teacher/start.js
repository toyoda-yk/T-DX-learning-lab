import {guardTeacher} from '../teacher-access.js?v=20261129153026921';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129153026921');
  document.querySelector('main').hidden=false;
}
