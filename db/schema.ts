import { sqliteTable, text, integer, real, primaryKey, index } from 'drizzle-orm/sqlite-core';
export const users = sqliteTable('tc_users', {
 id: text('id').primaryKey(), username: text('username').notNull().unique(),
 password: text('password').notNull(), created: integer('created').notNull()
});
export const sessions = sqliteTable('tc_sessions', {
 token: text('token').primaryKey(), uid: text('uid').notNull().references(()=>users.id,{onDelete:'cascade'}),
 csrf: text('csrf').notNull(), expires: integer('expires').notNull()
},t=>[index('tc_sessions_expiry').on(t.expires)]);
export const preferences = sqliteTable('tc_preferences', {
 uid: text('uid').primaryKey().references(()=>users.id,{onDelete:'cascade'}), payload:text('payload').notNull()
});
export const attempts = sqliteTable('tc_attempts', {
 id: integer('id').primaryKey({autoIncrement:true}), uid:text('uid').notNull().references(()=>users.id,{onDelete:'cascade'}),
 lesson:integer('lesson').notNull(), accuracy:real('accuracy').notNull(), wpm:real('wpm').notNull(), passed:integer('passed').notNull(), created:integer('created').notNull()
},t=>[index('tc_attempts_owner').on(t.uid,t.lesson)]);
export const duels = sqliteTable('tc_duels', {
 code:text('code').primaryKey(), owner:text('owner').notNull().references(()=>users.id,{onDelete:'cascade'}),
 text:text('text').notNull(), created:integer('created').notNull(), expires:integer('expires').notNull(),
 starts:integer('starts'), winner:text('winner')
},t=>[index('tc_duels_expiry').on(t.expires)]);
export const players = sqliteTable('tc_players', {
 code:text('code').notNull().references(()=>duels.code,{onDelete:'cascade'}), uid:text('uid').notNull().references(()=>users.id,{onDelete:'cascade'}),
 ready:integer('ready').notNull().default(0), position:integer('position').notNull().default(0), errors:integer('errors').notNull().default(0),
 seq:integer('seq').notNull().default(0), finished:integer('finished')
},t=>[primaryKey({columns:[t.code,t.uid]})]);
export const limits = sqliteTable('tc_limits', {
 key:text('key').primaryKey(), hits:integer('hits').notNull(), expires:integer('expires').notNull()
},t=>[index('tc_limits_expiry').on(t.expires)]);
