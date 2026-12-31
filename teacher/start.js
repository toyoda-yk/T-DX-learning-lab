import {guardTeacher} from '../teacher-access.js?v=20261231130840144';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261231130840144');
  document.querySelector('main').hidden=false;
}
