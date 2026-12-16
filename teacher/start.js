import {guardTeacher} from '../teacher-access.js?v=20261216130134278';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261216130134278');
  document.querySelector('main').hidden=false;
}
