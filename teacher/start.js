import {guardTeacher} from '../teacher-access.js?v=20261231142319888';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261231142319888');
  document.querySelector('main').hidden=false;
}
