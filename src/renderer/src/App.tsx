import { useEffect } from 'react'
import MainApp from './MainApp'
import SearchWindow from './SearchWindow'

export default function App() {
  const isSearch = window.location.hash.includes('search')

  useEffect(() => {
    document.body.classList.toggle('search-window', isSearch)
  }, [isSearch])

  return isSearch ? <SearchWindow /> : <MainApp />
}