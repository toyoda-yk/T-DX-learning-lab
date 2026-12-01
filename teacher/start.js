import {guardTeacher} from '../teacher-access.js?v=20261201205555864';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261201205555864');
  document.querySelector('main').hidden=false;
}
