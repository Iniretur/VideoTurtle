import type { FreeReverseSearchLink } from '../types';

export function buildClientVisualSearchLinks(imageUrl?: string): FreeReverseSearchLink[] {
  const url = (imageUrl || '').trim();
  if (!/^https?:\/\//i.test(url) || /localhost|127\.0\.0\.1/i.test(url)) {
    return [
      { label: 'Google Lens', url: 'https://lens.google.com/' },
      { label: 'Яндекс Картинки', url: 'https://yandex.ru/images/' },
      { label: 'Bing Visual Search', url: 'https://www.bing.com/visualsearch' },
      { label: 'Google Картинки', url: 'https://images.google.com/' },
      { label: 'TinEye', url: 'https://tineye.com/' },
      { label: 'Baidu 识图', url: 'https://graph.baidu.com/' },
      { label: '360 识图', url: 'https://st.so.com/' },
      { label: 'Sogou 识图', url: 'https://pic.sogou.com/' },
      { label: 'SauceNAO', url: 'https://saucenao.com/' },
      { label: 'IQDB', url: 'https://iqdb.org/' },
      { label: 'Ascii2D', url: 'https://ascii2d.net/' },
      { label: 'Karma Decay', url: 'https://karmadecay.com/' },
      { label: 'ImgOps', url: 'https://imgops.com/' },
    ];
  }
  const encoded = encodeURIComponent(url);
  return [
    {
      label: 'Google Lens',
      url: `https://lens.google.com/uploadbyurl?url=${encoded}`,
    },
    {
      label: 'Яндекс Картинки',
      url: `https://yandex.ru/images/search?rpt=imageview&url=${encoded}`,
    },
    {
      label: 'Bing Visual Search',
      url: `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${encoded}`,
    },
    {
      label: 'Google Картинки',
      url: `https://www.google.com/searchbyimage?image_url=${encoded}&client=app`,
    },
    {
      label: 'TinEye',
      url: `https://tineye.com/search?url=${encoded}`,
    },
    {
      label: 'Baidu 识图',
      url: `https://graph.baidu.com/details?isfromtusoupc=1&tn=pc&carousel=0&promotion_name=pc_image_shituindex&extUiData%5BisLogoShow%5D=1&image=${encoded}`,
    },
    {
      label: '360 识图',
      url: `https://st.so.com/r?src=st_www&imgurl=${encoded}`,
    },
    {
      label: 'Sogou 识图',
      url: `https://pic.sogou.com/ris?query=${encoded}&flag=1`,
    },
    {
      label: 'SauceNAO',
      url: `https://saucenao.com/search.php?url=${encoded}`,
    },
    {
      label: 'IQDB',
      url: `https://iqdb.org/?url=${encoded}`,
    },
    {
      label: 'Ascii2D',
      url: `https://ascii2d.net/search/url/${encoded}`,
    },
    {
      label: 'Karma Decay',
      url: `https://karmadecay.com/search?q=${encoded}`,
    },
    {
      label: 'ImgOps',
      url: `https://imgops.com/${url}`,
    },
  ];
}
