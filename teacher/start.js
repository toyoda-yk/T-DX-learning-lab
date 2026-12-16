import {guardTeacher} from '../teacher-access.js?v=20261216121836410';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261216121836410');
  document.querySelector('main').hidden=false;
}
