import {guardTeacher} from '../teacher-access.js';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js');
  document.querySelector('main').hidden=false;
}
