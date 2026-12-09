'use strict';

async function clickExamDownload(page,id,options){
 await page.locator('#'+id).click(options);
 const confirmation=page.locator('#examGlossExportWarning[open] [data-confirm-export]');
 if(await confirmation.isVisible())await confirmation.click();
}

module.exports={clickExamDownload};
