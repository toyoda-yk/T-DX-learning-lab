import {guardTeacher} from '../teacher-access.js?v=20261201203236393';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261201203236393');
  document.querySelector('main').hidden=false;
}
