import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_events_blocks_media_aspect_ratio" AS ENUM('5:4', '4:5', 'fit');
  CREATE TYPE "public"."enum_events_blocks_gallery_items_aspect_ratio" AS ENUM('5:4', '4:5', 'fit');
  CREATE TYPE "public"."enum__events_v_blocks_media_aspect_ratio" AS ENUM('5:4', '4:5', 'fit');
  CREATE TYPE "public"."enum__events_v_blocks_gallery_items_aspect_ratio" AS ENUM('5:4', '4:5', 'fit');
  CREATE TABLE "events_blocks_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" jsonb,
  	"block_name" varchar
  );
  
  CREATE TABLE "events_blocks_media" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"aspect_ratio" "enum_events_blocks_media_aspect_ratio" DEFAULT 'fit',
  	"block_name" varchar
  );
  
  CREATE TABLE "events_blocks_gallery_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"aspect_ratio" "enum_events_blocks_gallery_items_aspect_ratio" DEFAULT 'fit'
  );
  
  CREATE TABLE "events_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"block_name" varchar
  );
  
  CREATE TABLE "events_blocks_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_events_v_blocks_text" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" jsonb,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_events_v_blocks_media" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"aspect_ratio" "enum__events_v_blocks_media_aspect_ratio" DEFAULT 'fit',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_events_v_blocks_gallery_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"media_id" integer,
  	"caption" varchar,
  	"aspect_ratio" "enum__events_v_blocks_gallery_items_aspect_ratio" DEFAULT 'fit',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_events_v_blocks_gallery" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_events_v_blocks_embed" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"url" varchar,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "events_blocks_text" ADD CONSTRAINT "events_blocks_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_blocks_media" ADD CONSTRAINT "events_blocks_media_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_blocks_media" ADD CONSTRAINT "events_blocks_media_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_blocks_gallery_items" ADD CONSTRAINT "events_blocks_gallery_items_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events_blocks_gallery_items" ADD CONSTRAINT "events_blocks_gallery_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_blocks_gallery" ADD CONSTRAINT "events_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_blocks_embed" ADD CONSTRAINT "events_blocks_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_blocks_text" ADD CONSTRAINT "_events_v_blocks_text_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_blocks_media" ADD CONSTRAINT "_events_v_blocks_media_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v_blocks_media" ADD CONSTRAINT "_events_v_blocks_media_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_blocks_gallery_items" ADD CONSTRAINT "_events_v_blocks_gallery_items_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v_blocks_gallery_items" ADD CONSTRAINT "_events_v_blocks_gallery_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v_blocks_gallery"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_blocks_gallery" ADD CONSTRAINT "_events_v_blocks_gallery_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_events_v_blocks_embed" ADD CONSTRAINT "_events_v_blocks_embed_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_events_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "events_blocks_text_order_idx" ON "events_blocks_text" USING btree ("_order");
  CREATE INDEX "events_blocks_text_parent_id_idx" ON "events_blocks_text" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_text_path_idx" ON "events_blocks_text" USING btree ("_path");
  CREATE INDEX "events_blocks_media_order_idx" ON "events_blocks_media" USING btree ("_order");
  CREATE INDEX "events_blocks_media_parent_id_idx" ON "events_blocks_media" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_media_path_idx" ON "events_blocks_media" USING btree ("_path");
  CREATE INDEX "events_blocks_media_media_idx" ON "events_blocks_media" USING btree ("media_id");
  CREATE INDEX "events_blocks_gallery_items_order_idx" ON "events_blocks_gallery_items" USING btree ("_order");
  CREATE INDEX "events_blocks_gallery_items_parent_id_idx" ON "events_blocks_gallery_items" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_gallery_items_media_idx" ON "events_blocks_gallery_items" USING btree ("media_id");
  CREATE INDEX "events_blocks_gallery_order_idx" ON "events_blocks_gallery" USING btree ("_order");
  CREATE INDEX "events_blocks_gallery_parent_id_idx" ON "events_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_gallery_path_idx" ON "events_blocks_gallery" USING btree ("_path");
  CREATE INDEX "events_blocks_embed_order_idx" ON "events_blocks_embed" USING btree ("_order");
  CREATE INDEX "events_blocks_embed_parent_id_idx" ON "events_blocks_embed" USING btree ("_parent_id");
  CREATE INDEX "events_blocks_embed_path_idx" ON "events_blocks_embed" USING btree ("_path");
  CREATE INDEX "_events_v_blocks_text_order_idx" ON "_events_v_blocks_text" USING btree ("_order");
  CREATE INDEX "_events_v_blocks_text_parent_id_idx" ON "_events_v_blocks_text" USING btree ("_parent_id");
  CREATE INDEX "_events_v_blocks_text_path_idx" ON "_events_v_blocks_text" USING btree ("_path");
  CREATE INDEX "_events_v_blocks_media_order_idx" ON "_events_v_blocks_media" USING btree ("_order");
  CREATE INDEX "_events_v_blocks_media_parent_id_idx" ON "_events_v_blocks_media" USING btree ("_parent_id");
  CREATE INDEX "_events_v_blocks_media_path_idx" ON "_events_v_blocks_media" USING btree ("_path");
  CREATE INDEX "_events_v_blocks_media_media_idx" ON "_events_v_blocks_media" USING btree ("media_id");
  CREATE INDEX "_events_v_blocks_gallery_items_order_idx" ON "_events_v_blocks_gallery_items" USING btree ("_order");
  CREATE INDEX "_events_v_blocks_gallery_items_parent_id_idx" ON "_events_v_blocks_gallery_items" USING btree ("_parent_id");
  CREATE INDEX "_events_v_blocks_gallery_items_media_idx" ON "_events_v_blocks_gallery_items" USING btree ("media_id");
  CREATE INDEX "_events_v_blocks_gallery_order_idx" ON "_events_v_blocks_gallery" USING btree ("_order");
  CREATE INDEX "_events_v_blocks_gallery_parent_id_idx" ON "_events_v_blocks_gallery" USING btree ("_parent_id");
  CREATE INDEX "_events_v_blocks_gallery_path_idx" ON "_events_v_blocks_gallery" USING btree ("_path");
  CREATE INDEX "_events_v_blocks_embed_order_idx" ON "_events_v_blocks_embed" USING btree ("_order");
  CREATE INDEX "_events_v_blocks_embed_parent_id_idx" ON "_events_v_blocks_embed" USING btree ("_parent_id");
  CREATE INDEX "_events_v_blocks_embed_path_idx" ON "_events_v_blocks_embed" USING btree ("_path");
  INSERT INTO "events_blocks_text" ("_order", "_parent_id", "_path", "id", "text")
  SELECT 1, "id", 'content', substr(md5('event-description-' || "id"::text), 1, 24), "description"
  FROM "events"
  WHERE "description" IS NOT NULL;
  INSERT INTO "_events_v_blocks_text" ("_order", "_parent_id", "_path", "text", "_uuid")
  SELECT 1, "id", 'version.content', "version_description", substr(md5('event-version-description-' || "id"::text), 1, 24)
  FROM "_events_v"
  WHERE "version_description" IS NOT NULL;
  ALTER TABLE "events" DROP COLUMN "description";
  ALTER TABLE "_events_v" DROP COLUMN "version_description";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "events" ADD COLUMN "description" jsonb;
  ALTER TABLE "_events_v" ADD COLUMN "version_description" jsonb;
  UPDATE "events"
  SET "description" = "events_blocks_text"."text"
  FROM "events_blocks_text"
  WHERE "events_blocks_text"."_parent_id" = "events"."id"
    AND "events_blocks_text"."_path" = 'content'
    AND "events_blocks_text"."_order" = 1;
  UPDATE "_events_v"
  SET "version_description" = "_events_v_blocks_text"."text"
  FROM "_events_v_blocks_text"
  WHERE "_events_v_blocks_text"."_parent_id" = "_events_v"."id"
    AND "_events_v_blocks_text"."_path" = 'version.content'
    AND "_events_v_blocks_text"."_order" = 1;
  DROP TABLE "events_blocks_text" CASCADE;
  DROP TABLE "events_blocks_media" CASCADE;
  DROP TABLE "events_blocks_gallery_items" CASCADE;
  DROP TABLE "events_blocks_gallery" CASCADE;
  DROP TABLE "events_blocks_embed" CASCADE;
  DROP TABLE "_events_v_blocks_text" CASCADE;
  DROP TABLE "_events_v_blocks_media" CASCADE;
  DROP TABLE "_events_v_blocks_gallery_items" CASCADE;
  DROP TABLE "_events_v_blocks_gallery" CASCADE;
  DROP TABLE "_events_v_blocks_embed" CASCADE;
  DROP TYPE "public"."enum_events_blocks_media_aspect_ratio";
  DROP TYPE "public"."enum_events_blocks_gallery_items_aspect_ratio";
  DROP TYPE "public"."enum__events_v_blocks_media_aspect_ratio";
  DROP TYPE "public"."enum__events_v_blocks_gallery_items_aspect_ratio";`)
}
