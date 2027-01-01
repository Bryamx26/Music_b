/** Real answers of Internet Archive, from the 1st of January 2027, shortened. */

export const SEARCH_ANSWER = {
  responseHeader: { status: 0 },
  response: {
    numFound: 16866,
    start: 0,
    docs: [
      {
        creator: 'No-Source Netlabel',
        identifier: 'NS050',
        licenseurl: 'http://creativecommons.org/licenses/by-nc-sa/4.0/',
        title: 'Another Day, Another Way',
        year: 2012,
      },
      {
        identifier: 'mia049',
        licenseurl: 'http://creativecommons.org/licenses/by-nd-nc/1.0/',
        title: 'Aphilas - Instrumentally Ill EP [mia049]',
      },
    ],
  },
};

const MP3 = 'NorthHiveTileShore-Homeworld-01Homeworld.mp3';

export const ALBUM_ANSWER = {
  files_count: 24,
  server: 'ia800500.us.archive.org',
  dir: '/22/items/gv385',
  workable_servers: ['ia800500.us.archive.org'],
  metadata: {
    identifier: 'gv385',
    title: '[GV-385] North hive & Tile shore - Homeworld',
    creator: 'North hive & Tile shore',
    date: '2015-03-16',
    licenseurl: 'http://creativecommons.org/licenses/by-nc-nd/3.0/',
    subject: ['ambient', 'drone'],
  },
  files: [
    {
      name: 'NorthHiveTileShore-2015Homeworld320.zip',
      source: 'original',
      format: 'ZIP',
      size: '124992525',
      md5: 'af92dbe9d8c1ab49091b4f6be57858c7',
    },
    {
      name: MP3,
      source: 'original',
      format: 'VBR MP3',
      size: '61150718',
      length: '1525.08',
      track: '1',
      title: 'North hive & Tile shore - Homeworld - 01 Homeworld',
      artist: 'North hive & Tile shore',
      album: 'Homeworld',
      md5: '55beced366c1db833239f9884ea9db11',
    },
    {
      name: 'NorthHiveTileShore-Homeworld-01Homeworld.ogg',
      source: 'derivative',
      format: 'Ogg Vorbis',
      size: '18555935',
      length: '1525.06',
      original: MP3,
      md5: 'f0467b74a552c94d80525cb9951ff5ac',
    },
    {
      name: 'NorthHiveTileShore-Homeworld-01Homeworld_spectrogram.png',
      source: 'derivative',
      format: 'Spectrogram',
      size: '263172',
      original: MP3,
      md5: 'f09186ef4c5a18cdd00275faad477a9d',
    },
    {
      name: 'cover.jpg',
      source: 'original',
      format: 'JPEG',
      size: '2690539',
      md5: 'cfec88a6a1733fe120895877351d61a7',
    },
    {
      name: 'cover_thumb.jpg',
      source: 'derivative',
      format: 'JPEG Thumb',
      size: '5230',
      original: 'cover.jpg',
      md5: 'a77cb1774830c0ba451ef17f5fdb74d9',
    },
    {
      name: 'gv385_files.xml',
      source: 'original',
      format: 'Metadata',
      md5: '6be1076d1b4c940d83963cee8c2fdae5',
    },
  ],
};
