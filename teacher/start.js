import {guardTeacher} from '../teacher-access.js?v=20261201220332152';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261201220332152');
  document.querySelector('main').hidden=false;
}
