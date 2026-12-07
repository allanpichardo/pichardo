import * as migration_20261114_235748_initial from './20261114_235748_initial';
import * as migration_20261115_234109_media_pipeline from './20261115_234109_media_pipeline';
import * as migration_20261116_022008_content_model from './20261116_022008_content_model';
import * as migration_20261116_061627_media_aspect_ratio from './20261116_061627_media_aspect_ratio';
import * as migration_20261206_022643_navigation from './20261206_022643_navigation';
import * as migration_20261206_041631_hero_media from './20261206_041631_hero_media';
import * as migration_20261207_001434_event_content_blocks from './20261207_001434_event_content_blocks';
import * as migration_20261207_032702_tracking from './20261207_032702_tracking';
import * as migration_20261207_052222_seo_person_event_metadata from './20261207_052222_seo_person_event_metadata';

export const migrations = [
  {
    up: migration_20261114_235748_initial.up,
    down: migration_20261114_235748_initial.down,
    name: '20261114_235748_initial',
  },
  {
    up: migration_20261115_234109_media_pipeline.up,
    down: migration_20261115_234109_media_pipeline.down,
    name: '20261115_234109_media_pipeline',
  },
  {
    up: migration_20261116_022008_content_model.up,
    down: migration_20261116_022008_content_model.down,
    name: '20261116_022008_content_model',
  },
  {
    up: migration_20261116_061627_media_aspect_ratio.up,
    down: migration_20261116_061627_media_aspect_ratio.down,
    name: '20261116_061627_media_aspect_ratio',
  },
  {
    up: migration_20261206_022643_navigation.up,
    down: migration_20261206_022643_navigation.down,
    name: '20261206_022643_navigation',
  },
  {
    up: migration_20261206_041631_hero_media.up,
    down: migration_20261206_041631_hero_media.down,
    name: '20261206_041631_hero_media',
  },
  {
    up: migration_20261207_001434_event_content_blocks.up,
    down: migration_20261207_001434_event_content_blocks.down,
    name: '20261207_001434_event_content_blocks',
  },
  {
    up: migration_20261207_032702_tracking.up,
    down: migration_20261207_032702_tracking.down,
    name: '20261207_032702_tracking',
  },
  {
    up: migration_20261207_052222_seo_person_event_metadata.up,
    down: migration_20261207_052222_seo_person_event_metadata.down,
    name: '20261207_052222_seo_person_event_metadata'
  },
];
