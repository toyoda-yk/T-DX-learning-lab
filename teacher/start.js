import {guardTeacher} from '../teacher-access.js?v=20261227034951756';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261227034951756');
  document.querySelector('main').hidden=false;
}
