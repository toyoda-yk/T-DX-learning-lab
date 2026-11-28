import {guardTeacher} from '../teacher-access.js?v=20261128132937315';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261128132937315');
  document.querySelector('main').hidden=false;
}
