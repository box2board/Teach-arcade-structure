import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function openRoomDatabase(path,{exclusive=false}={}) {
  const sqlite = new DatabaseSync(path);
  if(exclusive) sqlite.exec('PRAGMA locking_mode=EXCLUSIVE');
  sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000');
  for (const name of ['0000_mayhem','0001_lobby_codes']) {
    sqlite.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8').replace('CREATE TABLE mayhem_rooms','CREATE TABLE IF NOT EXISTS mayhem_rooms'));
  }
  sqlite.exec('CREATE TABLE IF NOT EXISTS individual_rooms (code TEXT PRIMARY KEY,state TEXT NOT NULL,updated_at INTEGER NOT NULL)');
  if(!sqlite.prepare('PRAGMA table_info(individual_rooms)').all().some(column=>column.name==='bank')){
    sqlite.exec('ALTER TABLE individual_rooms ADD COLUMN bank TEXT');
  }
  const expire = (now) => {
    sqlite.exec('BEGIN');
    try {
      sqlite.prepare('DELETE FROM lobby_codes WHERE code IN (SELECT code FROM individual_rooms WHERE updated_at < ?)').run(now-86400000);
      sqlite.prepare('DELETE FROM individual_rooms WHERE updated_at < ?').run(now-86400000);
      sqlite.prepare('DELETE FROM lobby_codes WHERE code IN (SELECT code FROM mayhem_rooms WHERE updated_at < ?)').run(now-86400000);
      sqlite.prepare('DELETE FROM mayhem_rooms WHERE updated_at < ?').run(now-86400000);
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  };
  return {
    activeRows:()=>sqlite.prepare("SELECT state,revision FROM mayhem_rooms WHERE json_extract(state,'$.phase')='mini'").all(),
    prepare(query) {
      const statement = sqlite.prepare(query);
      return {bind(...args) {
        return {first:() => statement.get(...args), run:() => ({meta: statement.run(...args)})};
      }};
    },
    expire,
    close:() => sqlite.close()
  };
}

