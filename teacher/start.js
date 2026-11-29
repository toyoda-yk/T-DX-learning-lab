import {guardTeacher} from '../teacher-access.js?v=20261129142820873';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129142820873');
  document.querySelector('main').hidden=false;
}
