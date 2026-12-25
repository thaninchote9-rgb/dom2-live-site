import {Frame} from "../Frame";
import Editor from "./Editor";

export const metadata={
  title:"Фотостудия — примерь причёску и платье по фото",
  description:"Выбери портрет, примерь голливудские волны, алое платье или образ звезды реалити-шоу и скачай результат. Первое фото с водяным знаком бесплатно.",
  alternates:{canonical:"/studio"},
};
export default function Page(){
  return <Frame section="studio"><Editor/></Frame>;
}
