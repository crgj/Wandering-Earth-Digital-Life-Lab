import {cast} from './cast.js';
import {views} from './lib/views.js';

export const archives = cast.map(record=>({
  ...record,label:record.name+' · '+record.identity,
  view:views[record.id],
  thumb:'assets/thumbs/'+record.id+'.webp',
  src:'assets/draw/'+record.id+'.sog',
  mobile:'assets/draw/'+record.id+'.mobile.sog',
  extra:'assets/draw/'+record.id+'.extra.sog'
}));

export const number = i=>String(i+1).padStart(2,'0');
