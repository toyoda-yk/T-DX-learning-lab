import {guardTeacher} from '../teacher-access.js?v=20261129125828510';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129125828510');
  document.querySelector('main').hidden=false;
}
