import {guardTeacher} from '../teacher-access.js?v=20261129102343887';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129102343887');
  document.querySelector('main').hidden=false;
}
