import {guardTeacher} from '../teacher-access.js?v=20261129093855056';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261129093855056');
  document.querySelector('main').hidden=false;
}
