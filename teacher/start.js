import {guardTeacher} from '../teacher-access.js?v=20261128140059401';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261128140059401');
  document.querySelector('main').hidden=false;
}
