import {guardTeacher} from '../teacher-access.js?v=20261130035605497';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261130035605497');
  document.querySelector('main').hidden=false;
}
