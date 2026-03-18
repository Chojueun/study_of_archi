import React, { useState } from 'react';
import { Search, Image as ImageIcon } from 'lucide-react';
import { GlossaryItem } from '../types';

export default function GlossaryTab({ glossary }: { glossary: GlossaryItem[] }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const categories = ['all', ...Array.from(new Set(glossary.map(g => g.category)))];

  const filteredData = glossary.filter(item => {
    const matchesSearch = item.term.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.definition.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="용어 또는 내용 검색..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
        >
          <option value="all">모든 영역</option>
          {categories.filter(c => c !== 'all').map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredData.map(item => (
          <div key={item.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col">
            {item.imageUrl ? (
              <img 
                src={item.imageUrl} 
                alt={item.term} 
                className="w-full h-48 object-cover border-b border-slate-100"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-48 bg-slate-100 flex items-center justify-center border-b border-slate-100">
                <ImageIcon className="w-8 h-8 text-slate-300" />
              </div>
            )}
            <div className="p-5 flex-1 flex flex-col">
              <span className="inline-block px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-md w-fit mb-3">
                {item.category}
              </span>
              <h3 className="text-lg font-bold text-slate-800 mb-2">{item.term}</h3>
              <p className="text-sm text-slate-600 leading-relaxed flex-1">{item.definition}</p>
            </div>
          </div>
        ))}
        
        {filteredData.length === 0 && (
          <div className="col-span-full text-center py-12 text-slate-500">
            검색 결과가 없습니다.
          </div>
        )}
      </div>
    </div>
  );
}
