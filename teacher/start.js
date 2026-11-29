import {guardTeacher} from '../teacher-access.js?v=20261129073355538';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129073355538');
  document.querySelector('main').hidden=false;
}
