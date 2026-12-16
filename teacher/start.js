import {guardTeacher} from '../teacher-access.js?v=20261216145541516';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261216145541516');
  document.querySelector('main').hidden=false;
}
