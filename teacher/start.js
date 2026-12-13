import {guardTeacher} from '../teacher-access.js?v=20261213094744645';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261213094744645');
  document.querySelector('main').hidden=false;
}
