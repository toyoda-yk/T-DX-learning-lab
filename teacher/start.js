import {guardTeacher} from '../teacher-access.js?v=20261207113750195';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261207113750195');
  document.querySelector('main').hidden=false;
}
