import {guardTeacher} from '../teacher-access.js?v=20261213071348172';

if(guardTeacher('./','../',document.querySelector('#teacher-logout'))){
  await import('./admin.js?v=20261213071348172');
  document.querySelector('main').hidden=false;
}
