import {guardTeacher} from '../teacher-access.js?v=20261227045350662';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261227045350662');
  document.querySelector('main').hidden=false;
}
